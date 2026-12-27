import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"

const require = createRequire(import.meta.url)
const cm = require("../cli/index.js")

// @opencode/plugin@2.5.0 的 dist/promise/plugin.js 中 define 就是 identity；
// 本地目录插件未必能解析到该 SDK，因此可解析时走官方 define，否则用等价实现自包含降级。
let define = (plugin) => plugin
try {
  const sdk = await import("@opencode/plugin")
  if (sdk && sdk.Plugin && typeof sdk.Plugin.define === "function") define = sdk.Plugin.define
} catch (_) {
  // 未安装 SDK 时保持自包含，不影响 OpenCode 加载 default export 的 { id, setup }
}

const LOG = "[team/context-management]"
const EVENT_TYPES = [
  "session.execution.succeeded",
  "session.idle",
  "session.tool.success",
  "filesystem.changed",
  "session.compaction.started",
  "session.compaction.ended"
]
const CHECK_INTERVAL_MS = 2000

function log(...args) {
  console.log(LOG, ...args)
}

function detectChange(projectRoot) {
  const dir = path.join(projectRoot, "openspec", "changes")
  if (!fs.existsSync(dir)) return null
  const entries = fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => ({ name: e.name, time: fs.statSync(path.join(dir, e.name)).mtimeMs }))
    .sort((a, b) => b.time - a.time)
  return entries.length ? entries[0].name : null
}

/** 活跃上下文只从配置与已落盘的追溯索引读取，不从聊天记录 / 会话摘要推断 */
function activeContext(projectRoot, options) {
  const index = cm.persist.readIndex(projectRoot)
  const last = index.entries.length ? index.entries[index.entries.length - 1] : null
  return {
    reqId: options.reqId || (last && last.reqId) || null,
    changeId: options.changeId || (last && last.changeId) || detectChange(projectRoot),
    level: options.level || "L2",
    confluenceUrl: options.confluenceUrl || null,
    confluenceVersion: options.confluenceVersion || null,
    decisionSection: options.decisionSection || null
  }
}

async function executePlan(ctx, plan, sessionID, projectRoot) {
  if (!plan || plan.conclusion !== "PASS") return null
  if (plan.strategy === "new-session") {
    const created = await ctx.session.create(plan.create)
    const id = created && (created.id || (created.data && created.data.id))
    if (!id) throw new Error("ctx.session.create 未返回会话 ID")
    for (const item of plan.instructions) {
      await ctx.session.instructions.entry.put({ sessionID: id, key: item.sessionKey, value: item.value })
    }
    if (plan.prompt) await ctx.session.prompt({ sessionID: id, text: plan.prompt.text })
    log("new-session created:", id, "stage:", plan.create.metadata.stage)
    return { strategy: "new-session", sessionID: id }
  }
  if (plan.strategy === "compaction") {
    await ctx.session.compact({ sessionID })
    log("compaction fallback queued for session:", sessionID)
    return { strategy: "compaction", sessionID }
  }
  return null
}

/** 阶段完成检查 → Handoff → 持久化 → 策略执行；只读判定，不通过则完全不动作 */
async function checkStageCompletion(ctx, ctxInfo, sessionID, forceCompaction) {
  const { projectRoot, options } = ctxInfo
  const active = activeContext(projectRoot, options)
  if (!active.reqId || !active.changeId) {
    log("BLOCKED: 未配置 reqId / changeId，且不从会话内容推测；跳过交接")
    return
  }
  const stages = cm.stageStatus.stagesForLevel(active.level)
  for (const stage of stages) {
    const status = cm.stageStatus.stageStatus({ projectRoot, change: active.changeId, stage, level: active.level })
    if (status.conclusion !== "PASS") continue
    const key = cm.stageStatus.eventKey({
      reqId: active.reqId, change: active.changeId, stage,
      artifactFingerprint: status.artifactFingerprint
    })
    if (await ctx.storage.get("processed/" + key)) continue

    const completion = cm.runStageCompletion({
      projectRoot, reqId: active.reqId, changeId: active.changeId, stage,
      level: active.level, confluenceUrl: active.confluenceUrl,
      confluenceVersion: active.confluenceVersion, decisionSection: active.decisionSection,
      sessionRef: sessionID || null,
      strategyOptions: {
        defaultStrategy: options.defaultStrategy || "new-session",
        explicit: options.explicit,
        compactionSignal: forceCompaction === true,
        allowStageCompaction: options.allowStageCompaction === true,
        withinStageLongSession: options.withinStageLongSession === true
      }
    })
    if (completion.conclusion !== "PASS") {
      log("BLOCKED:", stage, (completion.issues || []).join("；") || completion.reason)
      continue
    }
    try {
      const executed = await executePlan(ctx, completion.plan, sessionID, projectRoot)
      await ctx.storage.set("processed/" + key, {
        reqId: active.reqId, changeId: active.changeId, stage,
        strategy: completion.strategy, handoff: completion.handoffFile,
        session: executed, at: new Date().toISOString()
      })
      log("handoff persisted:", stage, completion.strategy, key)
    } catch (e) {
      log("BLOCKED: 执行 Session 管理失败：", String(e && e.message ? e.message : e))
    }
  }
}

export default define({
  id: "team.context-management",
  setup(ctx) {
    const options = ctx.options || {}
    const projectRoot = options.projectRoot || ctx.location.directory
    const ctxInfo = { projectRoot, options }
    const controller = new AbortController()
    let lastCheck = 0

    void (async () => {
      // Compaction 兜底：确定性摘要跳过模型压缩，避免改写已确认业务规则
      if (options.deterministicCompaction !== false) {
        await ctx.session.hook("compaction", (event) => {
          const active = activeContext(projectRoot, options)
          const latest = cm.persist.readLatestHandoff(projectRoot, active.reqId, active.changeId)
          if (!latest) return
          const check = cm.handoff.validateHandoff(latest.text)
          if (check.conclusion !== "PASS") {
            log("BLOCKED: 最新 Handoff 校验失败，不接管压缩结果")
            return
          }
          const plan = cm.session.compactionPlan({ handoffText: latest.text })
          if (plan.conclusion !== "PASS") return
          event.system.push({ type: "text", text: plan.systemAnchor })
          event.result = plan.result
        })
      }

      for await (const event of ctx.event.subscribe({ types: EVENT_TYPES, signal: controller.signal })) {
        try {
          const sessionID = event.data && event.data.sessionID
          if (event.type === "session.compaction.ended") {
            const active = activeContext(projectRoot, options)
            const latest = cm.persist.readLatestHandoff(projectRoot, active.reqId, active.changeId)
            if (latest && event.data && typeof event.data.text === "string") {
              const check = cm.session.validateCompactionSummary(event.data.text, latest.text)
              if (check.conclusion !== "PASS") {
                log("BLOCKED: 压缩摘要规则锚不一致，回退独立 New Session：", check.issues.join("；"))
                const plan = cm.session.newSessionPlan({ handoffText: latest.text })
                await executePlan(ctx, plan, sessionID, projectRoot)
              }
            }
            continue
          }
          const now = Date.now()
          if (now - lastCheck < CHECK_INTERVAL_MS) continue
          lastCheck = now
          await checkStageCompletion(ctx, ctxInfo, sessionID, event.type === "session.compaction.started")
        } catch (e) {
          log("事件处理失败（不影响主流程）：", String(e && e.message ? e.message : e))
        }
      }
    })().catch((e) => log("初始化失败（不影响主流程）：", String(e && e.message ? e.message : e)))

    return () => controller.abort()
  }
})

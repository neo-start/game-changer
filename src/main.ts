import path from 'path'
import process from 'process'
import { InMemoryToolRegistry, DefaultToolExecutor } from './tools/ToolRegistry'
import { FileReadTool } from './tools/filesystem/FileReadTool'
import { FileWriteTool } from './tools/filesystem/FileWriteTool'
import { CommandTool } from './tools/process/CommandTool'
import { CodeAgentImpl } from './agents/CodeAgent'
import { OrchestratorImpl } from './core/orchestrator/Orchestrator'
import { NoopLLMClient } from './core/llm/NoopLLMClient'
import { DeepSeekClient } from './core/llm/DeepSeekClient'
import { runCli } from './cli'

async function main(): Promise<void> {
  const workspaceRoot = process.cwd()
  const args = process.argv.slice(2)
  const initialPrompt = args[0] || 'hello from game-changer'
  const targetPath = args[1]

  const registry = new InMemoryToolRegistry()

  registry.register({ definition: FileReadTool })
  registry.register({ definition: FileWriteTool })
  registry.register({ definition: CommandTool })

  const toolExecutor = new DefaultToolExecutor(registry)

  const apiKey = process.env.DEEPSEEK_API_KEY

  const llm = apiKey
    ? new DeepSeekClient({
        apiKey
      })
    : new NoopLLMClient()

  const codeAgent = new CodeAgentImpl('code', {
    defaultModel: 'noop',
    maxContextTokens: 8000
  })

  const orchestrator = new OrchestratorImpl(
    {
      workspaceRoot,
      defaultModel: 'noop'
    },
    [codeAgent],
    toolExecutor,
    llm
  )

  await runCli(orchestrator, {
    workspaceRoot,
    initialPrompt,
    targetPath
  })

  const outputPath = targetPath
    ? path.join(workspaceRoot, targetPath)
    : path.join(workspaceRoot, 'tmp', 'code-agent-output.txt')

  process.stdout.write(`written to ${outputPath}\n`)
}

main().catch(error => {
  const message = error instanceof Error ? error.message : String(error)
  process.stderr.write(`${message}\n`)
  process.exitCode = 1
})

import { Orchestrator, UserRequest } from '../core/orchestrator/Orchestrator'

export interface CliOptions {
  workspaceRoot: string
  initialPrompt: string
  targetPath?: string
}

function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export async function runCli(
  orchestrator: Orchestrator,
  options: CliOptions
): Promise<void> {
  const request: UserRequest = {
    id: generateId(),
    workspaceRoot: options.workspaceRoot,
    text: options.initialPrompt,
    createdAt: Date.now(),
    targetPath: options.targetPath
  }

  await orchestrator.createPlanFromUserRequest({ request })

  let finished = false

  while (!finished) {
    const step = await orchestrator.runNextStep()
    finished = step.isFinished
  }
}

import { ChatMessage, UUID } from '../../shared/types'
import { TaskNode, TaskPlan } from './TaskGraph'
import { Agent, AgentOutput } from '../../agents/types'
import { LLMClient } from '../llm/LLMClient'
import {
  ToolContext,
  ToolExecutor
} from '../../tools/types'

export interface UserRequest {
  id: string
  workspaceRoot: string
  text: string
  createdAt: number
  targetPath?: string
}

export interface OrchestratorConfig {
  workspaceRoot: string
  defaultModel: string
}

export interface OrchestratorState {
  plan?: TaskPlan
  messages: ChatMessage[]
}

export interface OrchestratorStepResult {
  updatedPlan: TaskPlan
  lastAgentOutput: AgentOutput
  isFinished: boolean
}

export interface Orchestrator {
  createPlanFromUserRequest(input: {
    request: UserRequest
  }): Promise<TaskPlan>

  runNextStep(): Promise<OrchestratorStepResult>

  setPlan(plan: TaskPlan): void
  getState(): OrchestratorState
}

export class OrchestratorImpl implements Orchestrator {
  private config: OrchestratorConfig
  private agents: Map<string, Agent>
  private state: OrchestratorState
  private toolExecutor: ToolExecutor
  private llm: LLMClient

  constructor(
    config: OrchestratorConfig,
    agents: Agent[],
    toolExecutor: ToolExecutor,
    llm: LLMClient
  ) {
    this.config = config
    this.agents = new Map(agents.map(a => [a.id, a]))
    this.toolExecutor = toolExecutor
    this.llm = llm
    this.state = { messages: [] }
  }

  async createPlanFromUserRequest(input: {
    request: UserRequest
  }): Promise<TaskPlan> {
    const id = generateId()
    const now = Date.now()

    const userMessage: ChatMessage = {
      id: generateId(),
      role: 'user',
      content: input.request.text,
      timestamp: now
    }

    this.state.messages.push(userMessage)

    const task: TaskNode = {
      id,
      type: 'code_change',
      title: 'code change from user request',
      description: input.request.text,
      parentId: undefined,
      dependsOn: [],
      assignedAgentId: 'code',
      status: 'pending',
      createdAt: now,
      updatedAt: now,
      payload: {
        targetPath: input.request.targetPath ?? 'tmp/code-agent-output.txt',
        content: input.request.text
      }
    }

    const plan: TaskPlan = {
      rootTaskId: task.id,
      tasks: [task]
    }

    this.state.plan = plan

    return plan
  }

  async runNextStep(): Promise<OrchestratorStepResult> {
    if (!this.state.plan) {
      throw new Error('plan is not initialized')
    }

    const plan = this.state.plan
    const task = pickNextTask(plan)

    if (!task) {
      return {
        updatedPlan: plan,
        lastAgentOutput: {
          updatedTask: undefined,
          updatedPlan: plan,
          messages: [],
          toolInvocations: []
        },
        isFinished: true
      }
    }

    const agent = this.agents.get(task.assignedAgentId ?? '')

    if (!agent) {
      throw new Error('no agent for task')
    }

    const agentOutput = await agent.handle(
      {
        task,
        plan,
        messages: this.state.messages
      },
      {
        id: agent.id,
        kind: agent.kind,
        displayName: agent.id,
        llm: this.llm,
        tools: {
          register() {},
          getTool() {
            return undefined
          },
          listTools() {
            return []
          }
        },
        toolExecutor: this.toolExecutor,
        workspaceRoot: this.config.workspaceRoot
      }
    )

    if (agentOutput.messages.length > 0) {
      this.state.messages.push(...agentOutput.messages)
    }

    if (agentOutput.updatedTask) {
      const index = plan.tasks.findIndex(t => t.id === agentOutput.updatedTask?.id)
      if (index >= 0) {
        plan.tasks[index] = agentOutput.updatedTask
      }
    }

    if (agentOutput.toolInvocations && agentOutput.toolInvocations.length > 0) {
      for (const invocation of agentOutput.toolInvocations) {
        const context: ToolContext = {
          invocationId: generateId(),
          taskId: invocation.taskId as UUID,
          workspaceRoot: this.config.workspaceRoot,
          cwd: this.config.workspaceRoot
        }

        await this.toolExecutor.invoke(
          invocation.toolName,
          invocation.args,
          context
        )
      }
    }

    const finished = plan.tasks.every(
      t => t.status === 'completed' || t.status === 'failed' || t.status === 'cancelled'
    )

    this.state.plan = plan

    return {
      updatedPlan: plan,
      lastAgentOutput: agentOutput,
      isFinished: finished
    }
  }

  setPlan(plan: TaskPlan): void {
    this.state.plan = plan
  }

  getState(): OrchestratorState {
    return this.state
  }
}

function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function pickNextTask(plan: TaskPlan): TaskNode | undefined {
  return plan.tasks.find(task => task.status === 'pending')
}

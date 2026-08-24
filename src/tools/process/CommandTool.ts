import path from 'path'
import { ToolDefinition, ToolContext } from '../types'

export interface CommandArgs {
  command: string
  cwd?: string
  timeoutMs?: number
}

export interface CommandResult {
  command: string
  cwd: string
  exitCode: number | null
  stdout: string
  stderr: string
}

function resolveCwd(workspaceRoot: string, cwd?: string): string {
  const root = path.resolve(workspaceRoot)

  if (!cwd) {
    return root
  }

  const resolved = path.resolve(root, cwd)

  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new Error('cwd is outside of workspace root')
  }

  return resolved
}

export const CommandTool: ToolDefinition<CommandArgs, CommandResult> = {
  name: 'run_command',
  category: 'process',
  description: 'Run a shell command inside the workspace',
  validateArgs: args => {
    const value = args as Partial<CommandArgs>

    if (!value.command || typeof value.command !== 'string') {
      throw new Error('command is required and must be a string')
    }

    return {
      command: value.command,
      cwd: typeof value.cwd === 'string' ? value.cwd : undefined,
      timeoutMs:
        typeof value.timeoutMs === 'number' && Number.isFinite(value.timeoutMs)
          ? value.timeoutMs
          : undefined
    }
  },
  execute: async (args, context: ToolContext) => {
    const cwd = resolveCwd(context.workspaceRoot, args.cwd)

    const { exec } = await import('child_process')

    return new Promise<CommandResult>(resolve => {
      const child = exec(
        args.command,
        {
          cwd,
          timeout: args.timeoutMs
        },
        (error, stdout, stderr) => {
          const exitCode =
            typeof (error as any)?.code === 'number'
              ? (error as any).code
              : 0

          resolve({
            command: args.command,
            cwd,
            exitCode,
            stdout,
            stderr
          })
        }
      )

      child.on('error', () => {
        resolve({
          command: args.command,
          cwd,
          exitCode: null,
          stdout: '',
          stderr: 'failed to start process'
        })
      })
    })
  },
  parameterSchema: {
    type: 'object',
    properties: {
      command: { type: 'string' },
      cwd: { type: 'string' },
      timeoutMs: { type: 'number' }
    },
    required: ['command']
  }
}


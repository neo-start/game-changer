import fs from 'fs/promises'
import path from 'path'
import { ToolDefinition } from '../types'

export interface FileReadArgs {
  path: string
  encoding?: string
}

export interface FileReadResult {
  path: string
  content: string
}

function resolveInWorkspace(workspaceRoot: string, targetPath: string): string {
  const root = path.resolve(workspaceRoot)
  const resolved = path.resolve(root, targetPath)

  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new Error('Path is outside of workspace root')
  }

  return resolved
}

export const FileReadTool: ToolDefinition<FileReadArgs, FileReadResult> = {
  name: 'read_file',
  category: 'filesystem',
  description: 'Read a text file from workspace',
  validateArgs: args => args as FileReadArgs,
  execute: async (args, context) => {
    const target = resolveInWorkspace(context.workspaceRoot, args.path)
    const encoding = args.encoding ?? 'utf8'
    const content = await fs.readFile(target, {
      encoding: encoding as any
    })

    return {
      path: args.path,
      content: content as unknown as string
    }
  },
  parameterSchema: {
    type: 'object',
    properties: {
      path: { type: 'string' },
      encoding: { type: 'string' }
    },
    required: ['path']
  }
}

import fs from 'fs/promises'
import path from 'path'
import { ToolDefinition } from '../types'

export interface FileWriteArgs {
  path: string
  content: string
  encoding?: string
}

export interface FileWriteResult {
  path: string
  bytesWritten: number
}

function resolveInWorkspace(workspaceRoot: string, targetPath: string): string {
  const root = path.resolve(workspaceRoot)
  const resolved = path.resolve(root, targetPath)

  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new Error('Path is outside of workspace root')
  }

  return resolved
}

export const FileWriteTool: ToolDefinition<FileWriteArgs, FileWriteResult> = {
  name: 'write_file',
  category: 'filesystem',
  description: 'Write a text file to workspace',
  validateArgs: args => args as FileWriteArgs,
  execute: async (args, context) => {
    const target = resolveInWorkspace(context.workspaceRoot, args.path)
    const encoding = args.encoding ?? 'utf8'
    const directory = path.dirname(target)

    await fs.mkdir(directory, { recursive: true })
    await fs.writeFile(target, args.content, { encoding: encoding as any })

    return {
      path: args.path,
      bytesWritten: args.content.length
    }
  },
  parameterSchema: {
    type: 'object',
    properties: {
      path: { type: 'string' },
      content: { type: 'string' },
      encoding: { type: 'string' }
    },
    required: ['path', 'content']
  }
}

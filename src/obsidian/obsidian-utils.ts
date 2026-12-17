export function stripObsidianLinkBrackets(input: string): string {
  if (!input) return input
  return input.replace(/\[\[|]]/g, '')
}

export function stripOnlyOuterObsidianLinkBrackets(input: string): string {
  if (!input) return input
  if (input.startsWith('[[') && input.endsWith(']]'))
    return input.replace(/\[\[|]]/g, '')
  return input
}

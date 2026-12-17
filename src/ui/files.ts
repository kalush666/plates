/** Hands a text file to the user: the share sheet where available (iOS), else a download. Resolves 'cancelled' when they closed the share sheet. */
export async function saveTextFile(name: string, text: string, type: string): Promise<'saved' | 'cancelled'> {
  const file = new File([text], name, { type })
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'saved' } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'cancelled'
    }
  }
  const url = URL.createObjectURL(file)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return 'saved'
}

/** Opens the system file picker and resolves with the file's text, or undefined if cancelled. */
export function pickTextFile(accept: string): Promise<string | undefined> {
  return new Promise((resolve) => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept })
    input.onchange = async () => resolve(await input.files?.[0]?.text())
    input.oncancel = () => resolve(undefined)
    input.click()
  })
}

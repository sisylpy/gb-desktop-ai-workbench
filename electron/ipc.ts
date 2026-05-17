import fs from 'node:fs'
import path from 'node:path'
import { ipcMain, dialog, shell, Notification } from 'electron'

async function downloadToFile(url: string, dest: string): Promise<void> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`下载失败：HTTP ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  fs.writeFileSync(dest, buf)
}

export function registerIpcHandlers(): void {
  ipcMain.handle(
    'download-file',
    async (_event, payload: { url: string; fileName: string }) => {
      const { canceled, filePath } = await dialog.showSaveDialog({
        defaultPath: path.basename(payload.fileName) || 'download',
      })
      if (canceled || !filePath) return { canceled: true as const }

      try {
        await downloadToFile(payload.url, filePath)
        if (Notification.isSupported()) {
          new Notification({ title: '下载完成', body: path.basename(filePath) }).show()
        }
        return { path: filePath }
      } catch (e) {
        return { error: e instanceof Error ? e.message : String(e) }
      }
    },
  )

  ipcMain.handle('open-file', async (_event, filePath: string) => {
    const err = await shell.openPath(filePath)
    if (err) throw new Error(err)
  })

  ipcMain.handle('show-in-folder', async (_event, filePath: string) => {
    shell.showItemInFolder(filePath)
  })
}

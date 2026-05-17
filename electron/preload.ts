import { contextBridge, ipcRenderer } from 'electron'

export type DownloadPayload = { url: string; fileName: string }

export type DownloadResult =
  | { canceled: true }
  | { path: string }
  | { error: string }

const electronAPI = {
  downloadFile: (payload: DownloadPayload): Promise<DownloadResult> =>
    ipcRenderer.invoke('download-file', payload),
  openFile: (filePath: string): Promise<void> => ipcRenderer.invoke('open-file', filePath),
  showInFolder: (filePath: string): Promise<void> =>
    ipcRenderer.invoke('show-in-folder', filePath),
}

contextBridge.exposeInMainWorld('electronAPI', electronAPI)

declare global {
  interface Window {
    electronAPI: typeof electronAPI
  }
}

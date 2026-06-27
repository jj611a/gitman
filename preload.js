const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  selectFolder: () => ipcRenderer.invoke('select-folder'),
  checkGitStatus: (folderPath) => ipcRenderer.invoke('check-git-status', folderPath),
  initGit: (folderPath) => ipcRenderer.invoke('git-init', folderPath),
  githubConnect: (token) => ipcRenderer.invoke('github-connect', token),
  githubGetRepos: (token) => ipcRenderer.invoke('github-get-repos', token),
  githubUpload: (params) => ipcRenderer.invoke('github-upload', params),
  onUploadProgress: (callback) => {
    const listener = (event, data) => callback(data);
    ipcRenderer.on('upload-progress', listener);
    return () => ipcRenderer.removeListener('upload-progress', listener);
  }
});

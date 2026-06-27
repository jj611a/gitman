const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const simpleGit = require('simple-git');

process.on('uncaughtException', (err) => {
  console.error('Main Uncaught Exception:', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('Main Unhandled Rejection:', reason);
});

const https = require('https');

// Disable hardware acceleration and GPU to prevent crashes in virtual/sandboxed environments
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('no-sandbox');

// helper function for GitHub API requests to avoid dependency on global fetch in main process
function githubRequest(path, token, method = 'GET', bodyData = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.github.com',
      port: 443,
      path: path,
      method: method,
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'GitMan-App',
        'X-GitHub-Api-Version': '2022-11-28'
      }
    };
    
    if (bodyData) {
      options.headers['Content-Type'] = 'application/json';
    }

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, body: parsed });
        } catch (e) {
          resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, rawBody: data });
        }
      });
    });

    req.on('error', (e) => {
      reject(e);
    });

    if (bodyData) {
      req.write(JSON.stringify(bodyData));
    }
    req.end();
  });
}

function createWindow() {
  // Create Splash Screen
  const splash = new BrowserWindow({
    width: 460,
    height: 320,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    resizable: false,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });
  splash.loadFile('splash.html');

  // Create Main Application Window
  const win = new BrowserWindow({
    width: 950,
    height: 780,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    backgroundColor: '#0f0f16',
    show: false
  });

  win.loadFile('index.html');


  // Smooth transition: close splash and show main app after loading animation completes
  win.once('ready-to-show', () => {
    setTimeout(() => {
      if (splash && !splash.isDestroyed()) {
        splash.destroy();
      }
      win.show();
    }, 2300);
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// IPC handler for selecting a folder
ipcMain.handle('select-folder', async () => {
  const focusedWindow = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
  const result = await dialog.showOpenDialog(focusedWindow, {
    properties: ['openDirectory']
  });
  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }
  const folderPath = result.filePaths[0];
  const folderName = path.basename(folderPath);
  
  let isGit = false;
  try {
    const git = simpleGit(folderPath);
    isGit = await git.checkIsRepo();
  } catch (err) {
    isGit = false;
  }
  
  return {
    path: folderPath,
    name: folderName,
    isGit
  };
});

// IPC handler for checking Git status
ipcMain.handle('check-git-status', async (event, folderPath) => {
  try {
    if (!fs.existsSync(folderPath)) {
      return { error: 'Folder does not exist' };
    }
    const git = simpleGit(folderPath);
    const isGit = await git.checkIsRepo();
    if (!isGit) {
      return { isGit: false };
    }
    const status = await git.status();
    const branches = await git.branchLocal();
    const remotes = await git.getRemotes(true);
    
    return {
      isGit: true,
      currentBranch: status.current,
      branches: branches.all,
      remotes: remotes,
      modified: status.modified,
      not_added: status.not_added,
      staged: status.staged,
      files: status.files
    };
  } catch (err) {
    return { error: err.message };
  }
});

// IPC handler for initializing Git
ipcMain.handle('git-init', async (event, folderPath) => {
  try {
    const git = simpleGit(folderPath);
    await git.init();
    
    // Rename/ensure main branch exists or set default
    try {
      await git.checkoutLocalBranch('main');
    } catch (e) {
      // In older git versions, checkoutLocalBranch might fail if there are no commits.
      // We can try to branch or ignore as it will default to master/main on first commit.
    }
    
    return { success: true };
  } catch (err) {
    return { error: err.message };
  }
});

// IPC handler for verifying GitHub token and loading profile (prevents CORS issues in renderer)
ipcMain.handle('github-connect', async (event, token) => {
  try {
    const result = await githubRequest('/user', token, 'GET');
    if (!result.ok) {
      throw new Error(result.body?.message || 'Failed to connect to GitHub. Verify your token permissions.');
    }
    return { success: true, user: result.body };
  } catch (err) {
    return { error: err.message };
  }
});

// IPC handler for fetching user's existing repositories (with write access)
ipcMain.handle('github-get-repos', async (event, token) => {
  try {
    const result = await githubRequest('/user/repos?per_page=100&sort=updated', token, 'GET');
    if (!result.ok) {
      throw new Error(result.body?.message || 'Failed to fetch repositories.');
    }
    return { success: true, repos: result.body };
  } catch (err) {
    return { error: err.message };
  }
});

// IPC handler for github upload/push flow
ipcMain.handle('github-upload', async (event, { folderPath, token, username, repoName, description, isPrivate, commitMessage, createRepo }) => {
  const git = simpleGit(folderPath);
  
  try {
    let remoteUrl = '';
    
    if (createRepo) {
      event.sender.send('upload-progress', { step: 'creating-repo', message: 'Creating repository on GitHub...' });
      
      const result = await githubRequest('/user/repos', token, 'POST', {
        name: repoName,
        description: description || '',
        private: isPrivate,
        auto_init: false
      });
      
      if (!result.ok) {
        throw new Error(result.body?.message || 'Failed to create GitHub repository. Verify your token or if the repository name already exists.');
      }
      
      remoteUrl = result.body.clone_url;
      event.sender.send('upload-progress', { step: 'repo-created', message: `Repository created: ${result.body.html_url}` });
    } else {
      remoteUrl = `https://github.com/${username}/${repoName}.git`;
    }
    
    event.sender.send('upload-progress', { step: 'configuring-remote', message: 'Configuring Git remote origin...' });
    
    // Inject username and PAT token into the remote URL to allow passwordless push
    const authRemoteUrl = remoteUrl.replace('https://github.com/', `https://${username}:${token}@github.com/`);
    
    const remotes = await git.getRemotes();
    const hasOrigin = remotes.some(r => r.name === 'origin');
    
    if (hasOrigin) {
      await git.remote(['set-url', 'origin', authRemoteUrl]);
    } else {
      await git.addRemote('origin', authRemoteUrl);
    }
    
    event.sender.send('upload-progress', { step: 'staging-files', message: 'Staging all files...' });
    await git.add('./*');
    
    event.sender.send('upload-progress', { step: 'committing', message: 'Creating local commit...' });
    
    // Setup local user credentials for git config just in case they aren't configured globally
    try {
      await git.addConfig('user.name', username, false, 'local');
      await git.addConfig('user.email', `${username}@users.noreply.github.com`, false, 'local');
    } catch (e) {
      // Ignore git config errors
    }
    
    try {
      await git.commit(commitMessage || 'Initial commit via GitMan');
    } catch (commitErr) {
      if (!commitErr.message.toLowerCase().includes('nothing to commit')) {
        throw commitErr;
      }
    }
    
    const status = await git.status();
    const branchName = status.current || 'main';
    
    event.sender.send('upload-progress', { step: 'pushing', message: `Pushing branch '${branchName}' to GitHub...` });
    
    // Push code
    await git.push('origin', branchName, { '-u': null });
    
    const publicUrl = `https://github.com/${username}/${repoName}`;
    event.sender.send('upload-progress', { step: 'completed', message: 'Successfully uploaded project!', url: publicUrl });
    
    return { success: true, url: publicUrl };
  } catch (err) {
    event.sender.send('upload-progress', { step: 'error', message: `Error occurred: ${err.message}` });
    return { error: err.message };
  }
});

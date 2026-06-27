// Visual debugger helper
function logDebug(message) {
  const dbg = document.getElementById('debug-log');
  if (dbg) {
    dbg.style.display = 'block';
    dbg.textContent += `${new Date().toLocaleTimeString()} - ${message}\n`;
    dbg.scrollTop = dbg.scrollHeight;
  }
}

// Global Error Handlers for debugging
window.onerror = function(message, source, lineno, colno, error) {
  logDebug(`CRITICAL ERROR: ${message} inside ${source}:${lineno}:${colno}`);
  return false;
};

window.onunhandledrejection = function(event) {
  logDebug(`UNHANDLED REJECTION: ${event.reason}`);
};

// State Management
let selectedFolder = null;
let gitStatus = null;
let githubToken = null;
let githubUser = null;
let userRepos = [];

// DOM Elements (assigned on DOMContentLoaded)
let githubCard, directoryCard, uploadDetailsCard;
let btnSelectFolder, folderDisplay, selectedFolderName, selectedFolderPath;
let gitStatusMsg, gitInitContainer, btnGitInit, gitDetailsContainer, gitBranch, gitFilesList;
let githubAuthContainer, githubProfileContainer, ghToken, btnConnectGithub;
let profileAvatar, profileName, profileUsername, profileMeta, btnDisconnect;
let repoName, repoNameContainer, repoSelectContainer, repoSelect, repoDesc, commitMsg, btnUpload;
let repoActionRadios, createOnlyFields;
let optionPublic, optionPrivate;
let progressModal, modalConsole, modalActions, btnOpenGithub, btnCloseModal;
let stepRepo, stepConfig, stepStage, stepCommit, stepPush;
let globalStatusIndicator, globalStatusText;

document.addEventListener('DOMContentLoaded', () => {
  logDebug('DOM Content Loaded. Initializing selectors...');
  try {
    // Select all DOM elements
    githubCard = document.getElementById('github-card');
    directoryCard = document.getElementById('directory-card');
    uploadDetailsCard = document.getElementById('upload-details-card');

    btnSelectFolder = document.getElementById('btn-select-folder');
    folderDisplay = document.getElementById('folder-display');
    selectedFolderName = document.getElementById('selected-folder-name');
    selectedFolderPath = document.getElementById('selected-folder-path');

    gitStatusMsg = document.getElementById('git-status-msg');
    gitInitContainer = document.getElementById('git-init-container');
    btnGitInit = document.getElementById('btn-git-init');
    gitDetailsContainer = document.getElementById('git-details-container');
    gitBranch = document.getElementById('git-branch');
    gitFilesList = document.getElementById('git-files-list');

    githubAuthContainer = document.getElementById('github-auth-container');
    githubProfileContainer = document.getElementById('github-profile-container');
    ghToken = document.getElementById('gh-token');
    btnConnectGithub = document.getElementById('btn-connect-github');

    profileAvatar = document.getElementById('profile-avatar');
    profileName = document.getElementById('profile-name');
    profileUsername = document.getElementById('profile-username');
    profileMeta = document.getElementById('profile-meta');
    btnDisconnect = document.getElementById('btn-disconnect');

    repoName = document.getElementById('repo-name');
    repoNameContainer = document.getElementById('repo-name-container');
    repoSelectContainer = document.getElementById('repo-select-container');
    repoSelect = document.getElementById('repo-select');
    repoDesc = document.getElementById('repo-desc');
    commitMsg = document.getElementById('commit-msg');
    btnUpload = document.getElementById('btn-upload');

    repoActionRadios = document.getElementsByName('repo-action');
    createOnlyFields = document.getElementById('create-only-fields');

    optionPublic = document.getElementById('option-public');
    optionPrivate = document.getElementById('option-private');

    progressModal = document.getElementById('progress-modal');
    modalConsole = document.getElementById('modal-console');
    modalActions = document.getElementById('modal-actions');
    btnOpenGithub = document.getElementById('btn-open-github');
    btnCloseModal = document.getElementById('btn-close-modal');

    stepRepo = document.getElementById('step-repo');
    stepConfig = document.getElementById('step-config');
    stepStage = document.getElementById('step-stage');
    stepCommit = document.getElementById('step-commit');
    stepPush = document.getElementById('step-push');

    globalStatusIndicator = document.getElementById('global-status-indicator');
    globalStatusText = document.getElementById('global-status-text');

    logDebug('DOM elements initialized. Registering listeners...');
    registerEventListeners();
    logDebug('Listeners registered successfully.');

    // Load credentials from local storage
    const savedToken = localStorage.getItem('gitman_token');
    const savedUserJson = localStorage.getItem('gitman_user');
    
    if (savedToken && savedUserJson) {
      try {
        githubToken = savedToken;
        githubUser = JSON.parse(savedUserJson);
        showProfile();
      } catch (e) {
        showAuth();
      }
    } else {
      showAuth();
    }
    
    if (commitMsg) {
      commitMsg.value = 'Initial commit via GitMan';
    }

    validateForm();
  } catch (err) {
    logDebug(`Initialization error: ${err.message}`);
  }
});

function registerEventListeners() {
  if (btnConnectGithub) {
    btnConnectGithub.addEventListener('click', async () => {
      logDebug('Connect button click event fired.');
      const token = ghToken ? ghToken.value.trim() : '';
      logDebug(`Pasted Token length: ${token.length}`);
      
      if (!token) {
        logDebug('Error: Token field is empty.');
        alert('Please enter a Personal Access Token.');
        return;
      }
      
      updateGlobalStatus('active', 'Connecting to GitHub...');
      btnConnectGithub.disabled = true;
      btnConnectGithub.textContent = 'Connecting...';
      
      try {
        logDebug('Invoking githubConnect IPC to main process...');
        const result = await window.electronAPI.githubConnect(token);
        logDebug(`IPC Response received: ${JSON.stringify(result)}`);
        
        if (result.error) {
          throw new Error(result.error);
        }
        
        githubToken = token;
        githubUser = result.user;
        
        localStorage.setItem('gitman_token', token);
        localStorage.setItem('gitman_user', JSON.stringify(result.user));
        
        showProfile();
        updateGlobalStatus('idle', 'GitHub Account Connected!');
      } catch (error) {
        alert(error.message);
        updateGlobalStatus('error', 'Connection failed');
        logDebug(`Connection error: ${error.message}`);
      } finally {
        btnConnectGithub.disabled = false;
        btnConnectGithub.textContent = 'Connect Account';
      }
    });
  }

  if (btnDisconnect) {
    btnDisconnect.addEventListener('click', () => {
      if (confirm('Are you sure you want to disconnect your GitHub account?')) {
        showAuth();
        updateGlobalStatus('idle', 'Disconnected');
      }
    });
  }

  if (btnSelectFolder) {
    btnSelectFolder.addEventListener('click', async () => {
      try {
        updateGlobalStatus('active', 'Selecting directory...');
        const folder = await window.electronAPI.selectFolder();
        if (folder) {
          selectedFolder = folder;
          
          if (selectedFolderName) selectedFolderName.textContent = folder.name;
          if (selectedFolderPath) selectedFolderPath.textContent = folder.path;
          if (folderDisplay) folderDisplay.classList.remove('hidden');
          
          const suggestedRepoName = folder.name
            .toLowerCase()
            .replace(/[^a-z0-9-_]/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '');
          if (repoName) repoName.value = suggestedRepoName;

          if (uploadDetailsCard) uploadDetailsCard.classList.remove('disabled');
          
          await refreshGitStatus();
        } else {
          updateGlobalStatus('idle', 'Idle');
        }
      } catch (error) {
        console.error('Error selecting folder:', error);
        alert(`Error selecting folder: ${error.message}`);
        updateGlobalStatus('error', 'Folder selection failed');
      }
    });
  }

  if (btnGitInit) {
    btnGitInit.addEventListener('click', async () => {
      if (!selectedFolder) return;
      
      updateGlobalStatus('active', 'Initializing git repo...');
      if (gitStatusMsg) gitStatusMsg.textContent = 'Initializing Git repository...';
      if (gitInitContainer) gitInitContainer.classList.add('hidden');
      
      const result = await window.electronAPI.initGit(selectedFolder.path);
      if (result.success) {
        await refreshGitStatus();
      } else {
        if (gitStatusMsg) gitStatusMsg.textContent = `Initialization failed: ${result.error}`;
        if (gitInitContainer) gitInitContainer.classList.remove('hidden');
        updateGlobalStatus('error', 'Git initialization failed');
      }
    });
  }

  if (repoActionRadios) {
    repoActionRadios.forEach(radio => {
      radio.addEventListener('change', (e) => {
        document.querySelectorAll('.toggle-option').forEach(opt => opt.classList.remove('active'));
        e.target.closest('.toggle-option').classList.add('active');

        if (e.target.value === 'create') {
          if (repoNameContainer) repoNameContainer.classList.remove('hidden');
          if (repoSelectContainer) repoSelectContainer.classList.add('hidden');
          if (createOnlyFields) createOnlyFields.classList.remove('hidden');
        } else {
          if (repoNameContainer) repoNameContainer.classList.add('hidden');
          if (repoSelectContainer) repoSelectContainer.classList.remove('hidden');
          if (createOnlyFields) createOnlyFields.classList.add('hidden');
          
          if (userRepos.length === 0) {
            loadUserRepositories();
          }
        }
        validateForm();
      });
    });
  }

  if (optionPublic) {
    optionPublic.addEventListener('click', () => {
      optionPublic.classList.add('active');
      if (optionPrivate) optionPrivate.classList.remove('active');
      const radio = document.querySelector('input[name="repo-visibility"][value="public"]');
      if (radio) radio.checked = true;
    });
  }

  if (optionPrivate) {
    optionPrivate.addEventListener('click', () => {
      optionPrivate.classList.add('active');
      if (optionPublic) optionPublic.classList.remove('active');
      const radio = document.querySelector('input[name="repo-visibility"][value="private"]');
      if (radio) radio.checked = true;
    });
  }

  if (repoName) repoName.addEventListener('input', validateForm);
  if (commitMsg) commitMsg.addEventListener('input', validateForm);
  if (repoSelect) repoSelect.addEventListener('change', validateForm);

  if (btnUpload) {
    btnUpload.addEventListener('click', async () => {
      if (btnUpload.disabled) return;

      const actionEl = document.querySelector('input[name="repo-action"]:checked');
      const action = actionEl ? actionEl.value : 'create';
      const createRepo = action === 'create';
      const repoNameVal = createRepo ? (repoName ? repoName.value.trim() : '') : (repoSelect ? repoSelect.value : '');
      const descVal = repoDesc ? repoDesc.value.trim() : '';
      const messageVal = commitMsg ? commitMsg.value.trim() : '';
      
      const visibilityEl = document.querySelector('input[name="repo-visibility"]:checked');
      const isPrivate = visibilityEl ? visibilityEl.value === 'private' : false;

      progressModal.classList.remove('hidden');
      if (modalActions) modalActions.classList.add('hidden');
      resetModalSteps(createRepo);
      updateGlobalStatus('active', 'Uploading to GitHub...');
      
      if (modalConsole) modalConsole.textContent = 'Preparing upload workflow...\n';

      const removeProgressSubscription = window.electronAPI.onUploadProgress((data) => {
        logToConsole(data.message);
        updateStepUI(data.step);
      });

      const result = await window.electronAPI.githubUpload({
        folderPath: selectedFolder.path,
        token: githubToken,
        username: githubUser.login,
        repoName: repoNameVal,
        description: descVal,
        isPrivate,
        commitMessage: messageVal,
        createRepo
      });

      removeProgressSubscription();

      if (modalActions) modalActions.classList.remove('hidden');

      if (result.success) {
        if (btnOpenGithub) {
          btnOpenGithub.href = result.url;
          btnOpenGithub.classList.remove('hidden');
        }
        updateGlobalStatus('success', 'Upload complete!');
        logToConsole(`\n✓ SUCCESS! Project available at: ${result.url}`);
        await refreshGitStatus();
      } else {
        if (btnOpenGithub) btnOpenGithub.classList.add('hidden');
        updateGlobalStatus('error', 'Upload failed');
        logToConsole(`\n❌ ERROR: ${result.error}`);
      }
    });
  }

  // About Modal
  const btnInfo = document.getElementById('btn-info');
  const aboutModal = document.getElementById('about-modal');
  const btnCloseAbout = document.getElementById('btn-close-about');

  if (btnInfo && aboutModal && btnCloseAbout) {
    btnInfo.addEventListener('click', () => {
      aboutModal.classList.remove('hidden');
    });
    
    btnCloseAbout.addEventListener('click', () => {
      aboutModal.classList.add('hidden');
    });
  }

  if (btnCloseModal) {
    btnCloseModal.addEventListener('click', () => {
      if (progressModal) progressModal.classList.add('hidden');
    });
  }
}

// Switch view states
function showAuth() {
  githubToken = null;
  githubUser = null;
  localStorage.removeItem('gitman_token');
  localStorage.removeItem('gitman_user');
  
  if (githubAuthContainer) githubAuthContainer.classList.remove('hidden');
  if (githubProfileContainer) githubProfileContainer.classList.add('hidden');
  if (ghToken) ghToken.value = '';
  
  if (directoryCard) directoryCard.classList.add('disabled');
  if (uploadDetailsCard) uploadDetailsCard.classList.add('disabled');
  
  selectedFolder = null;
  gitStatus = null;
  if (folderDisplay) folderDisplay.classList.add('hidden');
  
  validateForm();
}

function showProfile() {
  if (!githubUser) return;
  
  if (profileAvatar) profileAvatar.src = githubUser.avatar_url || '';
  if (profileName) profileName.textContent = githubUser.name || githubUser.login;
  if (profileUsername) profileUsername.textContent = `@${githubUser.login}`;
  if (profileMeta) profileMeta.textContent = `${githubUser.public_repos || 0} Public Repos`;
  
  if (githubAuthContainer) githubAuthContainer.classList.add('hidden');
  if (githubProfileContainer) githubProfileContainer.classList.remove('hidden');
  
  if (directoryCard) directoryCard.classList.remove('disabled');
  
  if (selectedFolder) {
    if (uploadDetailsCard) uploadDetailsCard.classList.remove('disabled');
  } else {
    if (uploadDetailsCard) uploadDetailsCard.classList.add('disabled');
  }
  
  loadUserRepositories();
  validateForm();
}

// Load User's Repositories
async function loadUserRepositories() {
  if (!githubToken || !repoSelect) return;
  
  repoSelect.innerHTML = '<option value="" disabled selected>Loading repositories...</option>';
  
  try {
    const result = await window.electronAPI.githubGetRepos(githubToken);
    if (result.error) {
      throw new Error(result.error);
    }
    
    userRepos = result.repos || [];
    repoSelect.innerHTML = '';
    
    if (userRepos.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'No repositories found';
      opt.disabled = true;
      opt.selected = true;
      repoSelect.appendChild(opt);
    } else {
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = '-- Choose a Repository --';
      placeholder.disabled = true;
      placeholder.selected = true;
      repoSelect.appendChild(placeholder);

      userRepos.forEach(repo => {
        const opt = document.createElement('option');
        opt.value = repo.name;
        opt.textContent = repo.name;
        repoSelect.appendChild(opt);
      });
    }
  } catch (error) {
    console.error('Failed to load repositories:', error);
    repoSelect.innerHTML = `<option value="" disabled selected>Error: ${error.message}</option>`;
  }
}

// Refresh Git Status Details
async function refreshGitStatus() {
  if (!selectedFolder) return;
  
  updateGlobalStatus('active', 'Reading git status...');
  const status = await window.electronAPI.checkGitStatus(selectedFolder.path);
  gitStatus = status;

  if (status.error) {
    if (gitStatusMsg) {
      gitStatusMsg.textContent = `Error: ${status.error}`;
      gitStatusMsg.classList.remove('hidden');
    }
    if (gitInitContainer) gitInitContainer.classList.add('hidden');
    if (gitDetailsContainer) gitDetailsContainer.classList.add('hidden');
    if (uploadDetailsCard) uploadDetailsCard.classList.add('disabled');
    updateGlobalStatus('error', 'Error reading status');
    return;
  }

  if (!status.isGit) {
    if (gitStatusMsg) {
      gitStatusMsg.textContent = 'Repository status: Uninitialized';
      gitStatusMsg.classList.remove('hidden');
    }
    if (gitInitContainer) gitInitContainer.classList.remove('hidden');
    if (gitDetailsContainer) gitDetailsContainer.classList.add('hidden');
    updateGlobalStatus('idle', 'Not a git repository');
  } else {
    if (gitStatusMsg) gitStatusMsg.classList.add('hidden');
    if (gitInitContainer) gitInitContainer.classList.add('hidden');
    if (gitDetailsContainer) gitDetailsContainer.classList.remove('hidden');
    
    if (gitBranch) gitBranch.textContent = status.currentBranch || 'main';
    
    if (gitFilesList) {
      gitFilesList.innerHTML = '';
      if (!status.files || status.files.length === 0) {
        gitFilesList.innerHTML = '<div class="helper-text" style="text-align: center; padding: 12px 0;">No changes to commit. Ready to upload!</div>';
      } else {
        status.files.forEach(file => {
          const fileItem = document.createElement('div');
          fileItem.className = 'file-item';
          
          const pathSpan = document.createElement('span');
          pathSpan.className = 'file-path';
          pathSpan.textContent = file.path;
          
          const statusSpan = document.createElement('span');
          statusSpan.className = `file-status ${getFileStatusClass(file.working_dir || file.index)}`;
          statusSpan.textContent = getFileStatusText(file.working_dir || file.index);
          
          fileItem.appendChild(pathSpan);
          fileItem.appendChild(statusSpan);
          gitFilesList.appendChild(fileItem);
        });
      }
    }

    updateGlobalStatus('idle', 'Ready to configure upload');
  }
  
  validateForm();
}

function getFileStatusClass(statusCode) {
  if (statusCode === 'M') return 'modified';
  if (statusCode === '?') return 'untracked';
  if (statusCode === 'D') return 'deleted';
  return 'modified';
}

function getFileStatusText(statusCode) {
  if (statusCode === 'M') return 'Modified';
  if (statusCode === '?') return 'Untracked';
  if (statusCode === 'D') return 'Deleted';
  return 'Modified';
}

function validateForm() {
  const actionEl = document.querySelector('input[name="repo-action"]:checked');
  const action = actionEl ? actionEl.value : 'create';
  
  const commitMsgVal = commitMsg ? (commitMsg.value ? commitMsg.value.trim() : '') : '';
  const hasFolderAndGit = selectedFolder && gitStatus && gitStatus.isGit;
  const isConnected = githubToken !== null && githubUser !== null;
  
  let isRepoValid = false;
  if (action === 'create') {
    const repoNameVal = repoName ? (repoName.value ? repoName.value.trim() : '') : '';
    isRepoValid = repoNameVal.length > 0;
  } else {
    isRepoValid = repoSelect && repoSelect.value && repoSelect.value !== '';
  }
  
  const isValid = isConnected &&
                  isRepoValid && 
                  commitMsgVal.length > 0 &&
                  hasFolderAndGit;
                  
  if (btnUpload) btnUpload.disabled = !isValid;
}

function updateGlobalStatus(state, text) {
  if (globalStatusIndicator && globalStatusText) {
    globalStatusIndicator.className = `status-indicator ${state}`;
    globalStatusText.textContent = text;
  }
}

function logToConsole(message) {
  if (modalConsole) {
    modalConsole.textContent += `${message}\n`;
    modalConsole.scrollTop = modalConsole.scrollHeight;
  }
}

function resetModalSteps(createRepo) {
  const steps = [stepRepo, stepConfig, stepStage, stepCommit, stepPush];
  steps.forEach(step => {
    if (step) step.className = 'step-item';
  });
  
  if (!createRepo && stepRepo) {
    stepRepo.classList.add('hidden');
  } else if (stepRepo) {
    stepRepo.classList.remove('hidden');
  }
}

function updateStepUI(currentStep) {
  const stepMap = {
    'creating-repo': { active: stepRepo },
    'repo-created': { done: stepRepo },
    'configuring-remote': { active: stepConfig, done: stepRepo },
    'staging-files': { active: stepStage, done: [stepRepo, stepConfig] },
    'committing': { active: stepCommit, done: [stepRepo, stepConfig, stepStage] },
    'pushing': { active: stepPush, done: [stepRepo, stepConfig, stepStage, stepCommit] },
    'completed': { done: [stepRepo, stepConfig, stepStage, stepCommit, stepPush] },
    'error': { error: true }
  };

  const actions = stepMap[currentStep];
  if (!actions) return;

  if (actions.error) {
    const activeStep = document.querySelector('.step-item.active');
    if (activeStep) {
      activeStep.classList.remove('active');
      activeStep.classList.add('error');
    } else if (stepPush) {
      stepPush.classList.add('error');
    }
    return;
  }

  if (actions.done) {
    const doneList = Array.isArray(actions.done) ? actions.done : [actions.done];
    doneList.forEach(el => {
      if (el) el.className = 'step-item done';
    });
  }

  if (actions.active && actions.active) {
    actions.active.className = 'step-item active';
  }
}

# 🚀 GitMan (NovaCore-tools)

[![Electron](https://img.shields.io/badge/Electron-31.0.0-47848F?logo=electron&logoColor=white)](https://electronjs.org)
[![NodeJS](https://img.shields.io/badge/Node.js-20.14.0-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**GitMan** is a sleek, premium, and easy-to-use desktop application designed to streamline the process of uploading your local projects and folders to GitHub. Built with modern glassmorphism design aesthetics and robust automation, it guides you step-by-step from zero to your remote repository in seconds.

---

## ✨ Features

* **⚡ Glassmorphic Startup Splash**: Frameless transparent loading screen with smooth animations.
* **🔒 Secure PAT Authentication**: Paste your GitHub Personal Access Token (PAT) for connection. Credentials are saved locally in secure application storage.
* **📂 Automated Git Inspector**: Select a folder, instantly view local branch info, modified/deleted/untracked files list, and initialize a Git repository in one click if it's missing.
* **📦 Dynamic Destination Selector**:
  * **Create New Repository**: Choose visibility (Public/Private) and add an optional description.
  * **Use Existing Repository**: Select from a dynamic dropdown listing your actual GitHub repositories loaded in the background.
* **🖥️ Console-style Progress Monitor**: Watch real-time logs in an terminal console overlay as GitMan hooks remotes, stages, commits, and pushes your codebase.
* **🛠️ Built-in Visual Debug Console**: Toggle logs dynamically inside the interface for transparent troubleshooting.

---

## 🛠️ Tech Stack & Dev Kit

* **Core Framework**: [Electron](https://www.electronjs.org/) (Chromium + Node.js shell)
* **Frontend**: HTML5, Vanilla CSS3 (Glassmorphism design tokens), Vanilla JS (ES6+)
* **APIs & Core**: Node `https` client (secure CORS-free API communication)
* **Automation**: `simple-git` integration with local system Git CLI
* **Packager**: `electron-builder` (Portable packaging configuration)

---

## 🚀 Getting Started

### Prerequisites

Ensure you have the following installed on your machine:
* [Node.js](https://nodejs.org/) (v18+)
* [Git CLI](https://git-scm.com/)

### Installation & Run in Development

1. Clone or copy this repository to your computer.
2. Open terminal in the project directory and install dependencies:
   ```bash
   npm install
   ```
3. Launch the application:
   ```bash
   npm start
   ```

### Packaging a Standalone Executable (`.exe`)

To compile the application into a standalone portable `.exe` file for Windows:
```bash
npm run dist
```
Once the build completes, find your packaged executable ready to share at:
📂 **`dist/gitman 1.0.0.exe`**

---

## 👨‍💻 Developer & Support

* **Developed By**: ivan (NovaCore-tools)
* **Support Email**: [jj611a@gmail.com](mailto:jj611a@gmail.com)
* **Feedback/Issues**: Create a GitHub issue on this repository or reach out directly.

---

*Made with 💜 by ivan - NovaCore-tools*

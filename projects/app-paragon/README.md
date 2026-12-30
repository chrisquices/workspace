<h1 align="center">Paragon</h1>

<br />

<p align="center">
    Browse, organize and play media in a local macOS library.
    <br />
    <br />
    <br />
    <img height="32" src="https://img.shields.io/badge/Swift-F05138?style=for-the-badge&amp;logo=swift&amp;logoColor=white" alt="Swift" />
    <img height="32" src="https://img.shields.io/badge/Vue-4FC08D?style=for-the-badge&amp;logo=vuedotjs&amp;logoColor=white" alt="Vue" />
</p>

<br />

<p align="center">
    <a href="#1-what-is-paragon">What is Paragon?</a> ·
    <a href="#2-requirements">Requirements</a> ·
    <a href="#3-installation">Installation</a> ·
    <a href="#4-usage">Usage</a>
</p>

<br />

## 1. What is Paragon?

Paragon watches the library for changes made in Finder. Each folder inside Spaces represents a Space, and its immediate subfolders are Collections.

---

## 2. Requirements

### 2.1 Running Paragon

- macOS 14 or later with read and write access to `/Volumes/1TB Card/Paragon Data`.

### 2.2 Building from source

- Xcode command line tools, Node.js and npm.

---

## 3. Installation

From `projects/app-paragon/`, install the desktop dependencies and build the app.

```bash
npm --prefix desktop ci
./build.sh
```


---

## 4. Usage

Mount the library card and open `build/Paragon.app`. Choose a Space and a Collection to browse files, preview documents or play media.

---

[Back to top ↑](#1-what-is-paragon)

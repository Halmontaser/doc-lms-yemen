---
description: How to use the WSL Terminal MCP server to run commands in WSL.
always_on: true
---

# WSL Terminal Plugin

This workspace includes a plugin that provides an MCP server (`wsl-bash`) for running terminal commands directly inside the WSL (Windows Subsystem for Linux) environment.

When you need to interact with the WSL project located at `~/projects/lms-test`, use the tools provided by this MCP server instead of running regular Windows PowerShell commands. The MCP server translates your command executions into the WSL environment.

**Important Note**: The MCP tools exposed by the `@modelcontextprotocol/server-bash` typically include commands like `execute_command` or similar. They allow you to execute bash commands inside the configured WSL directory.

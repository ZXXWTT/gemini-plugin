import * as vscode from 'vscode';

import {GeminiChatProvider} from "./chatProvider"

export function activate(context: vscode.ExtensionContext) {
    const provider = new GeminiChatProvider(context.extensionUri);
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider('gemini.chatView', provider)
    );
}
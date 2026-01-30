import * as vscode from 'vscode';
// 注意：需使用支持 Gemini 3 的最新版本 SDK
import { GoogleGenerativeAI } from "@google/generative-ai";

export class GeminiChatProvider implements vscode.WebviewViewProvider {
    private _view?: vscode.WebviewView;

    constructor(private readonly _extensionUri: vscode.Uri) {}

    public resolveWebviewView(webviewView: vscode.WebviewView) {
        this._view = webviewView;
        webviewView.webview.options = { enableScripts: true };
        webviewView.webview.html = this._getHtml(webviewView.webview);

        // 监听来自网页的消息
        webviewView.webview.onDidReceiveMessage(async (data) => {
            if (data.type === 'askGemini') {
                await this._callGemini3(data.value);
            }
        });
    }

    private async _callGemini3(prompt: string) {
        const apiKey = vscode.workspace.getConfiguration('gemini').get('apiKey') as string;
        const genAI = new GoogleGenerativeAI(apiKey);
        

        console.log(genAI);
        
        // 配置 Gemini 3 Pro 开启高等级思考
        const model = genAI.getGenerativeModel({ 
            model: "gemini-3-pro-preview",
            generationConfig: {
                // @ts-ignore: 最新版本的思考配置参数
                thinkingConfig: {
                    includeThoughts: true, 
                    thinkingLevel: "high" // 强制深度思考
                }
            }
        });

        try {
            const result = await model.generateContentStream(prompt);
            
            for await (const chunk of result.stream) {
                // 提取思考过程 (Thought Summary)
                // 在 Gemini 3 中，thinking_process 通常作为 response 里的一个单独部分返回
                const thought = (chunk as any).thoughtSummary; 
                const text = chunk.text();

                if (thought) {
                    this._view?.webview.postMessage({ type: 'thought', value: thought });
                }
                if (text) {
                    this._view?.webview.postMessage({ type: 'answer', value: text });
                }
            }
        } catch (err: any) {
            this._view?.webview.postMessage({ type: 'error', value: err.message });
        }
    }

    private _getHtml(webview: vscode.Webview) {
        return `
            <html>
                <style>
                    #thinking-box { background: #333; padding: 10px; border-left: 3px solid #007acc; font-style: italic; margin-bottom: 10px; display: none; }
                    #answer-box { line-height: 1.5; }
                    .label { font-weight: bold; font-size: 0.8em; color: #888; text-transform: uppercase; }
                </style>
                <body>
                    <input type="text" id="input" style="width:100%" placeholder="输入问题..." />
                    <button onclick="ask()" style="width:100%; margin-top:5px">询问 Gemini 3 Pro</button>
                    
                    <div style="margin-top: 20px;">
                        <div class="label">Thinking Process</div>
                        <div id="thinking-box"></div>
                        
                        <div class="label">Response</div>
                        <div id="answer-box"></div>
                    </div>

                    <script>
                        const vscode = acquireVsCodeApi();
                        const thinkingBox = document.getElementById('thinking-box');
                        const answerBox = document.getElementById('answer-box');

                        function ask() {
                            const val = document.getElementById('input').value;
                            console.log(val)
                            thinkingBox.innerHTML = '';
                            thinkingBox.style.display = 'block';
                            answerBox.innerHTML = '';
                            vscode.postMessage({ type: 'askGemini', value: val });
                        }

                        window.addEventListener('message', event => {
                            const message = event.data;
                            if (message.type === 'thought') {
                                thinkingBox.innerText += message.value;
                            } else if (message.type === 'answer') {
                                answerBox.innerText += message.value;
                            }
                        });
                    </script>
                </body>
            </html>`;
    }
}
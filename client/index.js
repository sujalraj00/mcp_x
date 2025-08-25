import { config } from 'dotenv';
import readline from 'readline/promises'
import { GoogleGenAI } from "@google/genai"
import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import { text } from 'stream/consumers';
import { type } from 'os';
config()


const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
let tools = []

const mcpClient = new Client ({
    name : "example-client",
    version : "1.0.0"
})

const chatHistory = [];
const rl = readline.createInterface({
input: process.stdin, 
output: process.stdout,
});

//mcpClient.connect(new SSEClientTransport( new URL("http://localhost:5001/sse")))
mcpClient.connect(new SSEClientTransport( new URL("https://mcp-x.onrender.com/sse")))
  .then(async () => {
    console.log("Connected to mcp server");

    tools = (await mcpClient.listTools()).tools.map(tool => {
        return {
           name : tool.name,
           description: tool.description,
           parameters : {
            type: tool.inputSchema.type,
            properties: tool.inputSchema.properties,
            required: tool.inputSchema.required
           }
        }
    })

    chatLoop();
   // console.log("Available tools:" , tools)
  })

async function chatLoop(toolCall) {

  if(toolCall) {
    console.log("Calling tool , ", toolCall.name);

    chatHistory.push({
        role: "model",
        parts: [
            {
                text: `Calling tool ${toolCall.name}`,
                type : "text"
            }
        ]
    })

    const toolResult = await mcpClient.callTool({
        name: toolCall.name,
        arguments: toolCall.args
   } )

   chatHistory.push(
    {
        role: "user",
        parts: [
            {
                text: "Tool result is : " + toolResult.content[0].text,
                type: "text"

            }
        ]
    }
   )
  }  else {
const question = await rl. question( 'You: ');
  
  chatHistory.push({
    role: "user",
   parts: [
    { 
        text: question,
        type: "text"
    }
   ]
  })
  }
  

  const response = await ai.models.generateContent({
    model: "gemini-2.0-flash",
    contents: chatHistory,
    config : {
        tools : [
            {
                functionDeclarations : tools
            }
        ]
    }
})

const functionCall = response.candidates[0].content.parts[0].functionCall
const responseText = response.candidates[0].content.parts[0].text;

if(functionCall) {
   return chatLoop(functionCall);
}

chatHistory.push({
  role: "model",
  parts : [{
    text: responseText,
    type: "text"
  }]

})

console.log (`Ai : ${responseText}`);

chatLoop()

}



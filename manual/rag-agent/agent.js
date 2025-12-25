import dotenv from "dotenv";
dotenv.config();
import { GoogleGenAI } from "@google/genai";
import { ChromaClient } from "chromadb";

const client = new ChromaClient();

const collection = await client.getOrCreateCollection({
  name: "eloquent_javascript",
});

const ai = new GoogleGenAI({});

const userQuestion = "What is a function?";

async function retrieve(question) {
  return collection.query({
    queryTexts: [question],
    nResults: 5,
  });
}

const retrievedChunks = (await retrieve(userQuestion)).documents[0].join(
  "\n---\n"
);

const systemInstruction = `Você é um expert em javascript. Responda apenas perguntas relacionadas a javascript. Se a pergunta não for relacionada a javascript, responda "Desculpe, não posso ajudar com isso. Responda a pergunta com base nos seguintes trechos retirados do livro 'Eloquent Javascript'.

${retrievedChunks}"
`;

async function main() {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    config: { systemInstruction: systemInstruction },
    contents: [{ role: "user", text: userQuestion }],
  });
  console.log(response.text);
}

await main();

import dotenv from "dotenv";
dotenv.config();
import { CheerioWebBaseLoader } from "@langchain/community/document_loaders/web/cheerio";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import {
  GoogleGenerativeAIEmbeddings,
  ChatGoogleGenerativeAI,
} from "@langchain/google-genai";
import { Chroma } from "@langchain/community/vectorstores/chroma";
import { pull } from "langchain/hub";
import { StateGraph, Annotation } from "@langchain/langgraph";

const url = "https://eloquentjavascript.net/1st_edition/print.html";

const cheerioLoader = new CheerioWebBaseLoader(url, {
  selector: ".block",
});

const docs = await cheerioLoader.load();
// console.log(docs);

const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: 1500,
  chunkOverlap: 300,
});

const allSplits = await splitter.splitDocuments(docs);
// console.log(allSplits);

const embeddings = new GoogleGenerativeAIEmbeddings({
  apiKey: process.env.GEMINI_API_KEY,
  model: "text-embedding-004",
  taskType: "RETRIEVAL_DOCUMENT",
});

const vectorStore = new Chroma(embeddings, {
  collectionName: "eloquent-javascript-gemini-embeddings",
});

// vectorStore.addDocuments(allSplits);

async function retrieve(state) {
  const retrieveDocs = await vectorStore.similaritySearch(state.question);
  return { docs: retrieveDocs };
}

// console.log(
//   await retrieve({
//     question: "como funciona uma função?",
//   })
// );

const promptTemplate = await pull("rlm/rag-prompt");

const llm = new ChatGoogleGenerativeAI({
  apiKey: process.env.GEMINI_API_KEY,
  model: "gemini-2.5-flash",
});

async function generate(state) {
  const docs = state.docs.map((doc) => doc.pageContent).join("\n");
  const prompt = `
    Você é um expert em javascript. Responda apenas perguntas relacionadas a javascript. Se a pergunta não for relacionada a javascript, responda "Desculpe, não posso ajudar com isso. Responda a pergunta com base nos seguintes trechos retirados do livro 'Eloquent Javascript'.

    DOCUMENTOS:
    ${docs}

    PERGUNTA:
    ${state.question}
    `;

  const response = await llm.invoke(prompt);

  return { answer: response };
}

const stateAnnotations = Annotation.Root({
  question: Annotation,
  docs: Annotation,
  answer: Annotation,
});

const graph = new StateGraph(stateAnnotations)
  .addNode("retrieve", retrieve)
  .addNode("generate", generate)
  .addEdge("__start__", "retrieve")
  .addEdge("retrieve", "generate")
  .addEdge("generate", "__end__")
  .compile();

const inputs = { question: "o que são closures em JavaScript?" };
// console.log(await graph.invoke(inputs));

// console.log(
//   await promptTemplate.invoke({
//     question: "o que são closures em JavaScript?",
//     context: [],
//   })
// );

const retrievedDocs = (
  await retrieve({
    question: "o que são closures em JavaScript?",
  })
).docs;

// console.log(
//   await generate({
//     question: "o que são closures em JavaScript?",
//     docs: retrievedDocs,
//   })
// );

async function getAnswer(question) {
  const inputs = { question: question };
  return await graph.invoke(inputs).then((state) => state.answer.content);
}

export { getAnswer };

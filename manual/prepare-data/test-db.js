import { ChromaClient } from "chromadb";

const client = new ChromaClient();

const collection = await client.getOrCreateCollection({
  name: "eloquent_javascript",
});

console.log(
  await collection.query({
    queryTexts: ["how functions work?"],
    nResults: 2,
  })
);

import { createValidationWorker } from "./imageValidation.worker";

const worker = createValidationWorker();
console.log("Validation worker started.");

worker.on("failed", (job, err) => {
  console.error(`Validation job failed: ${job?.id}`, err);
});

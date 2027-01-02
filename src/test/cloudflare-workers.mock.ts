// Import the Worker HTTP entry in Node without starting an actual workflow or Durable Object.
export class WorkflowEntrypoint {
  constructor() {
    throw Error("workflow_unavailable");
  }
}
export class DurableObject {
  constructor() {
    throw Error("durable_object_unavailable");
  }
}
export class RpcTarget extends DurableObject {}
export const exports = Object.freeze({});
export class EmailMessage extends DurableObject {}

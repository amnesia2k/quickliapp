import EventEmitter from "node:events";

class CronEmitter extends EventEmitter {}

export enum CronEvents {
  PROCESS_CSV_FILES = "PROCESS_CSV_FILES",
}

const cronEmitter = new CronEmitter();
export default cronEmitter;

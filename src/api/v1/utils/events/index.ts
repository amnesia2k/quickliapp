// import EventEmitter from "node:events";

// class BackgroundEmitterImpl extends EventEmitter {
//   getEvent(func: (...args: any[]) => Promise<void>, prefix = "_spawn_") {
//     return prefix + func.name + func.toString().replace(/\s/g, "");
//   }
//   spawn(func: (...args: any[]) => Promise<void>) {
//     const event = this.getEvent(func);
//     console.log("event", event);
//     this.on(event, async () => {
//       await func();

//       this.removeAllListeners(event);
//     });

//     this.emit(event);
//   }
// }

// const BackgroundEmitter = new BackgroundEmitterImpl();
// export default BackgroundEmitter;

// const processHeavyTask = async () => {
//   console.log("started");
//   await new Promise((resolve) => setTimeout(resolve, 2200));
//   console.log("ended");
// };

// BackgroundEmitter.spawn(async () => {
//   await processHeavyTask();
// });

// console.log("test");

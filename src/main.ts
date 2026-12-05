import { mount } from "svelte";
import "./app.css";
import App from "./App.svelte";
import { installGrain } from "./lib/grain.ts";

await installGrain();

export default mount(App, { target: document.getElementById("app")! });

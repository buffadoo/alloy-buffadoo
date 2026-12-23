// The script of VizPanel.html. The build puts it with all that it uses in
// out/visualizer.js.
import { Extension } from "./Extension";
import { Visualizer } from "./Visualizer";

new Visualizer(new Extension()).start();

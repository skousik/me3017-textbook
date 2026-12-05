% Transfer function of a circuit from its netlist, as the circuit builder does.
% ME 3017, Unit 6. Uses the Symbolic Math Toolbox and the Control System Toolbox.
% The netlist below is the builder's "Two-loop circuit" example. Open
% "Netlist for MATLAB" under the builder to copy the netlist of your own circuit.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

parts = [
    "W", "",   "0",   "n00", "n01";
    "C", "C1", "0.1", "n01", "n11";
    "W", "",   "0",   "n11", "n21";
    "R", "R",  "10",  "n01", "n02";
    "C", "C2", "0.1", "n02", "n12";
    "W", "",   "0",   "n12", "n22";
    "L", "L",  "1",   "n20", "n21";
    "W", "",   "0",   "n21", "n22";
];
src = ["V", "n00", "n20"];     % voltage source: + node, - node (ground)
out = ["V", "C2"];             % voltage across C2

[G, Gsym] = circuit_tf(parts, src, out);
disp("G(s) ="); disp(Gsym);
G
figure; step(G); grid on;

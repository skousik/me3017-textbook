% Marginal stability: a step gives a lasting oscillation, and a sine at the
% pole frequency gives resonance.
% ME 3017, Unit 10.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

zeta = 0;                 % damping ratio of the complex poles; try 0.05 and -0.02
w = sqrt(2);              % input frequency (rad/s)
G = tf(1, conv([1 1], [1 2*sqrt(2)*zeta 2]));
pole(G)

t = linspace(0, 40, 4001);
figure; step(G, t); grid on;

u = sin(w*t);
y = lsim(G, u, t);
figure; hold on;
plot(t, u, "--", "Color", c.gray, "LineWidth", 1.75);
plot(t, y, "Color", c.blue);
xlabel("time t (s)"); legend("input u", "output y");

% A tank that drains through a long pipe and a valve: the inertance of the
% water in the pipe makes the outflow overshoot the inflow.
% ME 3017, Unit 11. Uses the Control System Toolbox (tf, step).
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

L = 50;           % pipe length (m)
D = 0.05;         % pipe diameter (m)
R = 40;           % valve resistance (s/m^2)
Cap = 0.5;        % tank area, which is its capacitance in head units (m^2)
qi = 0.01;        % inflow step (m^3/s)
g = 9.81;

Ap = pi*D^2/4;               % pipe cross-section (m^2)
I = L/(g*Ap);                % inertance in head units (s^2/m^2)
G = tf(1, [I*Cap, R*Cap, 1]);    % Q_o/Q_i = 1/(I C s^2 + R C s + 1)
t = linspace(0, 900, 1801);
qo = qi*step(G, t);
H = tf([I, R], [I*Cap, R*Cap, 1]);   % H_c/Q_i, from h_c = I dq_o/dt + R q_o
h = qi*step(H, t);

figure;
subplot(2, 1, 1); plot(t, 1000*qo); hold on; yline(1000*qi, "--", "Color", c.gray);
ylabel("outflow $q_o$ (L/s)");
subplot(2, 1, 2); plot(t, h, "Color", c.orange); ylabel("tank level $h_c$ (m)");
xlabel("time $t$ (s)");
wn = 1/sqrt(I*Cap); zeta = R/2*sqrt(Cap/I);
fprintf("I = %.4g s^2/m^2, wn = %.3g rad/s, zeta = %.3g\n", I, wn, zeta);

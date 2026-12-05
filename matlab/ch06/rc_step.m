% Step response of an RC low-pass filter: capacitor voltage and current.
% ME 3017, Unit 6. Uses the Control System Toolbox (tf, step).
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

R = 10e3;      % resistance (ohm)
C = 100e-6;    % capacitance (F)
V = 5;         % step input voltage (V)

G = tf(1, [R*C 1]);              % V_o/V_i = 1/(RCs + 1)
t = linspace(0, 6, 1200);
vo = V*step(G, t);
i = (V - vo)/R*1000;              % loop law: i = (v_i - v_o)/R, in mA

figure;
subplot(2, 1, 1); plot(t, vo); ylabel("$v_o$ (V)");
subplot(2, 1, 2); plot(t, i, "Color", c.orange); ylabel("$i$ (mA)");
xlabel("time $t$ (s)");
fprintf("time constant RC = %.3g s\n", R*C);

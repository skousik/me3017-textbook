% Two RC stages: connected directly (loaded) and through an isolating amplifier.
% ME 3017, Unit 6. Uses the Control System Toolbox (tf, step).
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

R1 = 10e3; C1 = 100e-6;     % first stage
R2 = 10e3; C2 = 100e-6;     % second stage
K = 1;                      % amplifier gain

loaded = tf(1, [R1*R2*C1*C2, R1*C1 + R2*C2 + R1*C2, 1]);
isolated = tf(1, [R1*C1 1]) * K * tf(1, [R2*C2 1]);

t = linspace(0, 6*(R1*C1 + R2*C2 + R1*C2), 1200);
figure; hold on;
plot(t, step(isolated, t), "DisplayName", "with isolating amplifier");
plot(t, step(loaded, t), "DisplayName", "connected directly");
xlabel("time $t$ (s)"); ylabel("$V_\mathrm{out}$ (V) for a 1 V step"); legend("Location", "best");
fprintf("loading term R1*C2 = %.3g s\n", R1*C2);

% Ziegler-Nichols tuning of the process G(s) = 1/(s + 1)^3.
% ME 3017, Unit 12. Uses the Control System Toolbox.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

G = tf(1, [1 3 3 1]);
% Step 1: raise a proportional gain until the output oscillates steadily.
Ku = 8;                          % ultimate gain; try 6 and 10 to see decay and growth
[y, t] = step(feedback(Ku*G, 1), 30);
figure; plot(t, y, "Color", c.blue);
xlabel("time $t$ (s)"); ylabel("output $y$"); title("P control at the ultimate gain");

% Step 2: read the ultimate period from the oscillation, then apply the table.
Tu = 2*pi/sqrt(3);               % about 3.63 s, the period of the steady oscillation
kp = 0.6*Ku; Ti = Tu/2; Td = Tu/8;
K = pid(kp, kp/Ti, kp*Td);
figure; step(feedback(K*G, 1), 30);
title("Ziegler-Nichols PID");

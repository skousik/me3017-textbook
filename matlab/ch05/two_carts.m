% Two carts in state space, driven by a step force on cart 1.
% ME 3017, Unit 5. Uses the Control System Toolbox (ss, step).
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

m1 = 1; m2 = 1;      % masses (kg)
k1 = 10; k2 = 5;     % spring constants (N/m)
b = 0.5;             % damping (N s/m)
F0 = 4;              % step force (N)

A = [0 1 0 0;
     -(k1 + k2)/m1, -b/m1, k2/m1, b/m1;
     0 0 0 1;
     k2/m2, b/m2, -k2/m2, -b/m2]
B = [0; 1/m1; 0; 0];
C = [1 0 0 0; 0 0 1 0];    % measure both positions
D = [0; 0];

sys = ss(A, B, C, D);
t = linspace(0, 15, 1500);
y = F0 * step(sys, t);
figure; hold on;
plot(t, y(:, 1), "DisplayName", "$x_1$ (cart 1)");
plot(t, y(:, 2), "DisplayName", "$x_2$ (cart 2)");
xlabel("time $t$ (s)"); ylabel("position (m)"); legend("Location", "best");

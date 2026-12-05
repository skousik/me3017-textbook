% Pole placement for a self-balancing scooter (dimensionless units).
% theta'' = theta + u, v' = u, u = -k1*theta - k2*theta' - k3*(v - vd).
% ME 3017, Unit 11. Uses the Control System Toolbox.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

A = [0 1 0; 1 0 0; 0 0 0];       % state (theta, theta', v)
B = [0; 1; 1];
poles = [-2, -2 + 2i, -2 - 2i];  % desired closed-loop poles
k = place(A, B, poles)            % gives [17 22 -16]; acker(A, B, poles) gives the same

vd = 1;                           % desired speed
sys = ss(A - B*k, B*k(3), eye(3), 0);
[y, t] = step(sys*vd, 8);
figure; hold on;
plot(t, y(:, 1), "Color", c.blue, "DisplayName", "lean $\theta$");
plot(t, y(:, 3), "Color", c.orange, "DisplayName", "speed $v$");
xlabel("time $t$"); legend("Location", "best", "Interpreter", "latex");

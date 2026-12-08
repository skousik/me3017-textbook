% Model reference adaptive control of x' = a x + b u with unknown a.
% ME 3017, Unit 12.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

a = 1; b = 1;        % true plant (unstable when a > 0); the controller knows only sign(b)
ar = 2;              % reference model xr' = -ar*xr + ar*r
gamma = 2;           % adaptation gain
r = @(t) 1 - 2*(mod(floor(t/5), 2) == 1);   % square wave, period 10 s

% State (x, xr, kx, kr). Control u = kx*x + kr*r; update laws from a Lyapunov function.
f = @(t, z) [a*z(1) + b*(z(3)*z(1) + z(4)*r(t));
             -ar*z(2) + ar*r(t);
             -gamma*z(1)*(z(1) - z(2))*sign(b);
             -gamma*r(t)*(z(1) - z(2))*sign(b)];
[t, z] = ode45(f, [0 60], [0; 0; 0; 0], odeset("MaxStep", 0.01));

figure;
subplot(2, 1, 1); hold on;
plot(t, z(:, 2), "--", "Color", c.gray, "DisplayName", "reference model");
plot(t, z(:, 1), "Color", c.blue, "DisplayName", "plant");
ylabel("$x$"); legend("Location", "best");
subplot(2, 1, 2); hold on;
plot(t, z(:, 3), "Color", c.orange, "DisplayName", "$\hat{k}_x$");
plot(t, z(:, 4), "Color", c.purple, "DisplayName", "$\hat{k}_r$");
yline((-ar - a)/b, ":", "Color", c.orange, "HandleVisibility", "off");
yline(ar/b, ":", "Color", c.purple, "HandleVisibility", "off");
xlabel("time $t$ (s)"); ylabel("gains"); legend("Location", "best", "Interpreter", "latex");

% State plane of a spring-mass-damper (m = 1 kg): arrows of the state
% equation and one trajectory. ME 3017, Unit 5.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

k = 4;       % spring constant (N/m)
b = 0.5;     % damping (N s/m)
x0 = 1.5;    % initial position (m)
v0 = 0;      % initial velocity (m/s)

f = @(t, z) [z(2); -k*z(1) - b*z(2)];
[t, z] = ode45(f, [0 15], [x0; v0], odeset("MaxStep", 0.01));

[X, V] = meshgrid(linspace(-2.5, 2.5, 15), linspace(-6, 6, 13));
dX = V; dV = -k*X - b*V;
L = hypot(dX/5, dV/12);                  % normalize arrows in plot units
figure; hold on;
quiver(X, V, dX./L, dV./L, 0.4, "Color", c.gray);
plot(z(:, 1), z(:, 2), "LineWidth", 2.5);
plot(x0, v0, "o", "MarkerSize", 8);
xlim([-2.5 2.5]); ylim([-6 6]);
xlabel("position $x$ (m)"); ylabel("velocity $\dot{x}$ (m/s)");

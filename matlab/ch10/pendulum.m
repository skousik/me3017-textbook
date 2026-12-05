% Equilibria of a damped pendulum and their linearizations.
% ME 3017, Unit 10.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

cDamp = 0.5;                 % damping c (1/s); g/L = 4
th0 = 0.9; w0 = 0;        % initial angle (rad) and rate (rad/s)

f = @(t, z) [z(2); -4*sin(z(1)) - cDamp*z(2)];
for eq = [0, pi]
    J = [0 1; -4*cos(eq) -cDamp];
    fprintf("theta* = %.3f: eigenvalues of J = %s\n", eq, mat2str(eig(J).', 4));
end

% Nonlinear model, and the linearization about the nearest equilibrium.
eq = pi*round(th0/pi);
J = [0 1; -4*cos(eq) -cDamp];
[t, z] = ode45(f, [0 12], [th0; w0], odeset("MaxStep", 0.01));
[tl, d] = ode45(@(t, d) J*d, [0 12], [th0 - eq; w0], odeset("MaxStep", 0.01));

[TH, W] = meshgrid(linspace(-1.2, 4.4, 25), linspace(-6, 6, 25));
figure; hold on;
quiver(TH, W, W, -4*sin(TH) - cDamp*W, "Color", c.gray);
plot(z(:, 1), z(:, 2), "Color", c.blue);
plot(d(:, 1) + eq, d(:, 2), "--", "Color", c.orange);
plot([0 pi], [0 0], "o", "Color", c.navy, "MarkerFaceColor", c.navy);
axis([-1.2 4.4 -6 6]);
xlabel("angle \theta (rad)"); ylabel("rate d\theta/dt (rad/s)");
legend("", "nonlinear", "linearized", "equilibria");

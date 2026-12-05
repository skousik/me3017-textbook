% Linearize a damped pendulum about an equilibrium with a symbolic Jacobian,
% and compare the nonlinear and linearized models. ME 3017, Unit 9.
% Uses the Symbolic Math Toolbox.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

g = 9.81;           % gravity over rod length, g/L with L = 1 m (1/s^2)
b = 0.5;            % damping rate (1/s)
th_star = pi;       % equilibrium: 0 (hanging) or pi (upright)
z0 = [2.9; 0];      % initial state [theta; thetadot]

syms x1 x2
f = [x2; -g*sin(x1) - b*x2];
J = jacobian(f, [x1, x2]);
A = double(subs(J, [x1, x2], [th_star, 0]))
lambda = eig(A)

opts = odeset("RelTol", 1e-8, "MaxStep", 0.01);
[t, z] = ode45(@(t, z) [z(2); -g*sin(z(1)) - b*z(2)], [0 10], z0, opts);
[tl, d] = ode45(@(t, d) A*d, [0 10], z0 - [th_star; 0], opts);
keep = abs(d(:, 1)) < 20 & abs(d(:, 2)) < 40;   % drop the part that runs off the plot

figure; hold on;
plot(z(:, 1), z(:, 2));
plot(d(keep, 1) + th_star, d(keep, 2), "--");
plot(z0(1), z0(2), "o", "MarkerFaceColor", "w");
xlim([-3.5 7]); ylim([-8 8]);
xlabel("angle $\theta$ (rad)"); ylabel("angular velocity $\dot\theta$ (rad/s)");
legend("nonlinear model", "linearized model");

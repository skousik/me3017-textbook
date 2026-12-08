% Inverted pendulum on a cart: feedback linearization plus LQR.
% ME 3017, Unit 12. Uses the Control System Toolbox.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

g = 9.81; L = 0.5; cdamp = 0.2;  % cdamp = b/(m_p L)
uMax = 30;                        % cart acceleration limit (m/s^2)
theta0 = deg2rad(30);

% After feedback linearization, theta'' = v: a double integrator.
q = 9; r = 1;
K = lqr([0 1; 0 0], [0; 1], diag([q, 0]), r)   % closed form: [sqrt(q/r), sqrt(2*sqrt(q/r))]

v = @(z) -K*z(1:2);
exact = @(z) L/cos(z(1))*(v(z) - (g/L)*sin(z(1)) + cdamp*z(2));
linear = @(z) L*(v(z) - (g/L)*z(1) + cdamp*z(2));
laws = {exact, linear}; names = ["feedback linearization", "linearized model only"];
colors = {c.blue, c.orange};
fell = odeset("MaxStep", 0.002, "Events", @fallen);   % stop if the pendulum falls over
figure; hold on;
for j = 1:2
    u = @(z) min(max(laws{j}(z), -uMax), uMax);
    f = @(t, z) [z(2); (g/L)*sin(z(1)) - cdamp*z(2) + cos(z(1))/L*u(z)];
    [t, z] = ode45(f, [0 6], [theta0; 0], fell);
    plot(t, rad2deg(z(:, 1)), "Color", colors{j}, "DisplayName", names(j));
end
xlabel("time $t$ (s)"); ylabel("angle $\theta$ (deg)"); legend("Location", "best");

function [value, isterminal, direction] = fallen(~, z)
    value = abs(z(1)) - pi/2;
    isterminal = 1;
    direction = 0;
end

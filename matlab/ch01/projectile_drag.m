% Ball rolling off a 20 m cliff: a no-drag model compared with linear drag.
% ME 3017, Unit 1.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

g = 9.81;       % gravity (m/s^2)
h = 20;         % cliff height (m)
v0 = 10;        % launch speed (m/s)
c_drag = 0.2;   % drag per unit mass (1/s); the model ignores it

% State z = [x; y; xdot; ydot], with y measured upward from the cliff top.
f = @(t, z, cdrag) [z(3); z(4); -cdrag*z(3); -g - cdrag*z(4)];
opts = odeset("Events", @(t, z) landed(z, h), "MaxStep", 0.01);   % stop at the ground

figure; hold on; axis equal;
[~, zm] = ode45(@(t, z) f(t, z, 0), [0 10], [0; 0; v0; 0], opts);
[~, zd] = ode45(@(t, z) f(t, z, c_drag), [0 10], [0; 0; v0; 0], opts);
plot(zm(:, 1), zm(:, 2), "--", "Color", c.orange, "DisplayName", sprintf("model, no drag: lands at $x$ = %.1f m", zm(end, 1)));
plot(zd(:, 1), zd(:, 2), "Color", c.blue, "DisplayName", sprintf("with drag: lands at $x$ = %.1f m", zd(end, 1)));
xlabel("$x$ (m)"); ylabel("$y$ (m)"); legend("Location", "southwest");

function [value, isterminal, direction] = landed(z, h)
    value = z(2) + h;   % zero when the ball reaches y = -h
    isterminal = 1;
    direction = -1;
end

% Pendulum: nonlinear model theta'' + (g/L) sin(theta) = 0
% compared with its linearization theta'' + (g/L) theta = 0.
% ME 3017, Unit 3.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

g = 9.81;        % gravity (m/s^2)
L = 1.0;         % rod length (m)
pth0 = 60;       % release angle (deg); try 10, 90, and 170
theta0 = deg2rad(pth0);

nonlinear = @(t, z) [z(2); -(g/L)*sin(z(1))];
linear    = @(t, z) [z(2); -(g/L)*z(1)];

% Try a superposition test: also run each model from 2*theta0, halve the
% result, and plot it over the run from theta0. Which model matches itself?
t = linspace(0, 10, 2001);
opts = odeset("RelTol", 1e-8, "AbsTol", 1e-10);
[~, zn] = ode45(nonlinear, t, [theta0; 0], opts);
[~, zl] = ode45(linear, t, [theta0; 0], opts);

figure; hold on;
plot(t, rad2deg(zn(:, 1)), "DisplayName", "nonlinear");
plot(t, rad2deg(zl(:, 1)), "DisplayName", "linear");
xlabel("time $t$ (s)"); ylabel("angle $\theta$ (deg)"); legend("Location", "best");

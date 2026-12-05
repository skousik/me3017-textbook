% Spring-mass-damper built from its block diagram with series and feedback.
% ME 3017, Unit 4. Uses the Control System Toolbox (tf, series, feedback, step).
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

m = 1;      % mass (kg)
b = 0.6;    % damping (N s/m)
k = 4;      % spring constant (N/m)

integrator = tf(1, [1 0]);
inner = feedback(series(tf(1, m), integrator), b);   % U - k x  ->  xdot
G = feedback(series(inner, integrator), k)            % U  ->  x, equals 1/(m s^2 + b s + k)

% Simulate the ODE to see the signal on every wire for a unit step force.
f = @(t, z) [z(2); (1 - b*z(2) - k*z(1))/m];
[t, z] = ode45(f, [0 12], [0; 0], odeset("MaxStep", 0.01));
acc = (1 - b*z(:, 2) - k*z(:, 1))/m;

figure; hold on;
plot(t, acc, "DisplayName", "acceleration $\ddot{x}$");
plot(t, z(:, 2), "DisplayName", "velocity $\dot{x}$");
plot(t, z(:, 1), "DisplayName", "position $x$");
xlabel("time $t$ (s)"); ylabel("signal"); legend("Location", "best");

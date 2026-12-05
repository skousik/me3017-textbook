% Euler's method for a car coasting against drag, v' = u - c_d v|v|,
% compared with ode45. ME 3017, Unit 9.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

u = 3;          % driving acceleration (m/s^2)
c_d = 0.25;     % drag coefficient (1/m)
dt = 0.2;       % time step (s)
t_f = 5;        % final time (s)
v0 = 10;        % initial speed (m/s)

f = @(t, v) u - c_d*v.*abs(v);

% Euler's method, with t(1) = 0 holding the initial condition
t = 0:dt:t_f;
v = zeros(size(t));
v(1) = v0;
for n = 1:numel(t) - 1
    v(n + 1) = v(n) + dt*f(t(n), v(n));
end

[t_ref, v_ref] = ode45(f, [0 t_f], v0, odeset("RelTol", 1e-9, "MaxStep", 0.001));

figure; hold on;
plot(t_ref, v_ref);
plot(t, v, "o-", "MarkerSize", 4);
ylim([-6 12]);
xlabel("time $t$ (s)"); ylabel("speed $v$ (m/s)");
legend("accurate solution", sprintf("Euler, $\\Delta t$ = %.2f s", dt), "Interpreter", "latex");

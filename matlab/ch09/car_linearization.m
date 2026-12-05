% A car tracking a point that moves at 10 m/s, with nonlinear drag and with
% drag linearized about the speed v_lin. ME 3017, Unit 9.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

m = 1;          % mass (kg)
c_d = 1;        % drag coefficient (kg/m)
k_1 = 0.1;      % speed gain (N s/m)
k_2 = 10;       % position gain (N/m)
v_lin = 10;     % linearization speed v* (m/s)
x_0 = 0;        % initial position (m)
xdot_0 = 11;    % initial speed (m/s)
t_f = 8;        % duration (s)

force = @(t, z) -k_1*(z(2) - 10) - k_2*(z(1) - 10*t);
drag_lin = @(v) c_d*v_lin^2 + 2*c_d*v_lin*(v - v_lin);   % tangent line at v*

f_nonlin = @(t, z) [z(2); (force(t, z) - c_d*z(2)^2)/m];
f_linear = @(t, z) [z(2); (force(t, z) - drag_lin(z(2)))/m];

opts = odeset("MaxStep", 0.01);
[t_nl, z_nl] = ode45(f_nonlin, [0 t_f], [x_0; xdot_0], opts);
[t_li, z_li] = ode45(f_linear, [0 t_f], [x_0; xdot_0], opts);

figure; hold on;
plot(t_nl, z_nl(:, 2));
plot(t_li, z_li(:, 2), "--");
xlabel("time $t$ (s)"); ylabel("speed $\dot{x}$ (m/s)");
legend("nonlinear model", "linearized model");
fprintf("x - 10t at t = %g s: nonlinear %.2f m, linearized %.2f m\n", ...
    t_f, z_nl(end, 1) - 10*t_f, z_li(end, 1) - 10*t_f);

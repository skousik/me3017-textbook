% Tank with constant inflow: qdot = -c*q + r.
% ME 3017, Unit 2.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c_style = me3017_style("data");

q0 = 40;      % initial volume (L)
r = 4;        % inflow rate (L/s)
c = 0.2;      % flow coefficient (1/s)

t_end = min(60, max(10, 5/c));
[t, q] = ode45(@(t, q) -c*q + r, [0 t_end], q0, odeset("MaxStep", 0.05));
q_formula = q0*exp(-c*t) + (r/c)*(1 - exp(-c*t));

figure; hold on;
plot(t, q, "DisplayName", "numerical solution");
plot(t, q_formula, "--", "DisplayName", "formula");
xlabel("time $t$ (s)"); ylabel("volume $q$ (L)"); legend("Location", "best");

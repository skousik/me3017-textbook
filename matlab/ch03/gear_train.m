% Gear pair driven by a unit step torque, with a load inertia J and bearing
% damping b on the output shaft: J w2' = (n2/n1) tau1 - b w2, w1 = (n2/n1) w2.
% ME 3017, Unit 3.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

n1 = 12;         % input teeth
n2 = 24;         % output teeth
J = 0.5;         % load inertia (kg m^2)
b = 0.5;         % bearing damping (N m s/rad)
tau1 = 1.0;      % unit step input torque (N m)

ratio = n2 / n1;
tau2 = ratio * tau1;             % torque the output gear applies to the load shaft
tc = J / b;                      % time constant (s)

t = linspace(0, 10, 1001);
w2 = (tau2 / b) * (1 - exp(-t / tc));
w1 = ratio * w2;
fprintf("reflected inertia (n1/n2)^2 J = %.3f kg m^2\n", J / ratio^2);

figure;
subplot(2, 1, 1); hold on;
plot(t, tau1 * ones(size(t)), "DisplayName", "input $\tau_1$");
plot(t, tau2 * ones(size(t)), "DisplayName", "output $\tau_2$");
ylabel("torque (N m)"); legend("Location", "best");
subplot(2, 1, 2); hold on;
plot(t, w1, "DisplayName", "input $\omega_1$");
plot(t, w2, "DisplayName", "output $\omega_2$");
xlabel("time $t$ (s)"); ylabel("speed (rad/s)"); legend("Location", "best");

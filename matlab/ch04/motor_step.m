% Motor armature spun up by a step torque: J*wdot + b*w = tau.
% ME 3017, Unit 4. Uses the Control System Toolbox (tf, step).
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

J = 1;      % rotor inertia (kg m^2)
b = 2;      % bearing damping (N m s/rad)
a = 2;      % step torque (N m)

G = tf(1, [J b]);                      % Omega(s)/T(s) = 1/(J s + b)
t = linspace(0, min(30, max(5, 6*J/b)), 600);
w = a * step(G, t);                    % linearity: scale the unit step response

figure; hold on;
plot(t, w, "DisplayName", "$\omega(t)$");
yline(a/b, "--", "Color", c.gray, "LineWidth", 1.5, "DisplayName", "final value $a/b$");
xlabel("time $t$ (s)"); ylabel("angular velocity $\omega$ (rad/s)"); legend("Location", "best");
fprintf("pole at s = %.3g, time constant J/b = %.3g s, final value a/b = %.3g rad/s\n", -b/J, J/b, a/b);

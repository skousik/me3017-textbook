% Car pushed by a constant force against linear drag: m*xddot = u - c*xdot.
% ME 3017, Unit 4. Uses the Control System Toolbox (tf, step).
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c_style = me3017_style("data");

m = 1000;    % mass (kg)
c = 100;     % drag coefficient (N s/m)
F0 = 2000;   % drive force (N)

G = tf(1, [m c 0]);                    % X(s)/U(s) = 1/(m s^2 + c s)
t = linspace(0, 40, 800);
x = F0 * step(G, t);
x_asym = max(0, F0/c * (t - m/c));     % straight line the car approaches

figure; hold on;
plot(t, x, "DisplayName", "$x(t)$");
plot(t, x_asym, "--", "Color", c_style.gray, "LineWidth", 1.5, "DisplayName", "asymptote $(F_0/c)(t - m/c)$");
xlabel("time $t$ (s)"); ylabel("position $x$ (m)"); legend("Location", "best");
fprintf("terminal speed %.3g m/s; the car trails (F0/c) t by F0 m/c^2 = %.3g m\n", F0/c, F0*m/c^2);

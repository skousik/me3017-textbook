% A spring-mass-damper and its force-voltage analog circuit give the same response.
% ME 3017, Unit 6.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

m = 1; b = 0.6; k = 4;     % cart: mass (kg), damping (N s/m), stiffness (N/m)
u = 2;                     % step force (N)
L = m; R = b; C = 1/k;     % analogous circuit: L (H), R (ohm), C (F); v = u (V)

t = linspace(0, 12, 1200);
[~, zc] = ode45(@(t, z) [z(2); (u - b*z(2) - k*z(1))/m], t, [0; 0]);
[~, zq] = ode45(@(t, z) [z(2); (u - R*z(2) - z(1)/C)/L], t, [0; 0]);

figure; hold on;
plot(t, zc(:, 1), "DisplayName", "cart position $x$ (m)");
plot(t, zq(:, 1), "--", "DisplayName", "capacitor charge $q$ (C)");
xlabel("time $t$ (s)"); ylabel("$x$ (m) and $q$ (C)"); legend("Location", "best");

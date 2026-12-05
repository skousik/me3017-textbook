% Root locus of a motor balancing a pendulum, and a nonlinear simulation for one gain.
% ME 3017, Unit 10.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

m = 0.2; ell = 0.5; g = 9.81; b = 0.04; J = m*ell^2;
upright = true;           % false to hold it hanging down
tauD = 0.2;               % derivative time (s); 0 for P control
tauM = 0.05;              % motor lag (s); 0 for an ideal motor
K = 0.5;                  % gain (N m/rad); try 2

sgn = 1 - 2*upright;      % +1 hanging, -1 upright
G = tf([tauD 1], conv([J b sgn*m*g*ell], [tauM 1]));
figure; rlocus(G); grid on;
axis([-24 8 -14 14]);
disp("closed-loop poles:"); disp(pole(feedback(K*G, 1)));

% Nonlinear simulation from a 10-degree tilt; phi is the angle from hanging straight down.
phiStar = pi*upright;
uc = @(x) -K*(x(1) - phiStar + tauD*x(2));
if tauM > 0
    f = @(t, x) [x(2); (x(3) - b*x(2) - m*g*ell*sin(x(1)))/J; (uc(x) - x(3))/tauM];
else
    f = @(t, x) [x(2); (uc(x) - b*x(2) - m*g*ell*sin(x(1)))/J; 0];
end
th0 = deg2rad(10);
opts = odeset("MaxStep", 0.002, "Events", @(t, x) fell(x, phiStar));
[t, x] = ode45(f, [0 8], [phiStar + th0; 0; -K*th0], opts);
figure; plot(t, rad2deg(x(:, 1) - phiStar), "Color", c.blue);
xlim([0 8]); ylim([-90 90]);
xlabel("time t (s)"); ylabel("tilt \theta (deg)");

function [value, isterminal, direction] = fell(x, phiStar)
% Stop the simulation once the tilt passes 90 degrees.
value = abs(x(1) - phiStar) - pi/2;
isterminal = 1;
direction = 0;
end

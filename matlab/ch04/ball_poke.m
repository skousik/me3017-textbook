% Ball on a bowl (k > 0) or a hill (k < 0), poked with a unit impulse:
% xddot + b*xdot + k*x = u. ME 3017, Unit 4. Uses the Control System Toolbox.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

k = 1;      % curvature (1/s^2); try -1 for a hilltop
b = 0.3;    % rolling friction (1/s); try 0

G = tf(1, [1 b k]);
p = pole(G);
disp("poles:"); disp(p);
if all(real(p) < -1e-9)
    disp("stable: every pole has a negative real part");
elseif any(real(p) > 1e-9)
    disp("unstable: a pole has a positive real part");
else
    disp("marginally stable: a pole is on the imaginary axis");
end

t = linspace(0, 12, 1200);
x = impulse(G, t);
figure;
plot(t, x);
ylim([-3 3]);
xlabel("time $t$ (s)"); ylabel("position $x$");

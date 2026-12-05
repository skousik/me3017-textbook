% Block and tackle: a hanging mass m1 on the free end of the rope lifts a load
% m2 held by N rope segments, so (m2 + N^2 m1) x2'' = (N m1 - m2) g.
% ME 3017, Unit 3.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

N = 3;           % number of pulleys, and of rope segments holding the load
m1 = 8;          % hanging mass (kg); try 6 and 15
m2 = 20;         % load mass (kg)
g = 9.81;        % gravity (m/s^2)
rise = 1.2;      % height the load rises before it reaches the pulleys (m)

a2 = (N*m1 - m2) * g / (m2 + N^2*m1);   % load acceleration from the pulley model
if a2 <= 0
    fprintf("N m1 = %g kg is not more than m2 = %g kg, so the load stays on the ground.\n", N*m1, m2);
else
    tTop = sqrt(2 * rise / a2);
    t = linspace(0, tTop, 401);
    x2 = 0.5 * a2 * t.^2;
    T = m1 * (g - N*a2);                 % rope tension (N)
    fprintf("load acceleration %.3f m/s^2, tension %.1f N, time to the top %.2f s\n", a2, T, tTop);
    figure; hold on;
    plot(t, N * x2, "DisplayName", "fall of the hanging mass $x_1$");
    plot(t, x2, "DisplayName", "rise of the load $x_2$");
    xlabel("time $t$ (s)"); ylabel("distance (m)"); legend("Location", "best");
end
